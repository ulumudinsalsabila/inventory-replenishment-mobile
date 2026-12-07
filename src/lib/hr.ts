import type { ApiUser } from './api';

/** HR add-on (shift + attendance) status for the user: undefined when the add-on doesn't cover them. */
export const hrStatus = (user: ApiUser | null | undefined) => user?.features?.find((feature) => feature.key === 'HR')?.status;
/** Covered and still paid, so attendance can be recorded. */
export const hrActive = (user: ApiUser | null | undefined) => hrStatus(user) === 'ACTIVE';

export type AttendanceStatus = 'UPCOMING' | 'NOT_CLOCKED_IN' | 'ABSENT' | 'LEAVE' | 'WORKING' | 'PRESENT' | 'LATE' | 'NEEDS_CORRECTION' | 'UNSCHEDULED' | 'CANCELLED';

export const attendanceStatusLabel: Record<AttendanceStatus, { label: string; color: string; background: string }> = {
  UPCOMING: { label: 'Terjadwal', color: '#52657d', background: '#eef2f5' },
  NOT_CLOCKED_IN: { label: 'Belum masuk', color: '#b4690e', background: '#fff4e0' },
  ABSENT: { label: 'Alpa', color: '#c2352b', background: '#fff0ef' },
  LEAVE: { label: 'Izin/cuti', color: '#2f6fd0', background: '#e9f2ff' },
  WORKING: { label: 'Sedang kerja', color: '#2f6fd0', background: '#e9f2ff' },
  PRESENT: { label: 'Hadir', color: '#07845f', background: '#e4f8ef' },
  LATE: { label: 'Telat', color: '#b4690e', background: '#fff4e0' },
  NEEDS_CORRECTION: { label: 'Perlu koreksi', color: '#c2352b', background: '#fff0ef' },
  UNSCHEDULED: { label: 'Tanpa jadwal', color: '#2f6fd0', background: '#e9f2ff' },
  CANCELLED: { label: 'Dibatalkan', color: '#52657d', background: '#eef2f5' },
};

export type AttendanceView = {
  id: string; assignmentId: string | null; clockInAt: string; clockOutAt: string | null;
  lateMinutes: number; earlyLeaveMinutes: number; workedMinutes: number; overtimeMinutes: number; overtimeApproved: boolean; unscheduledApproved?: boolean;
  inSelfieUrl: string | null; outSelfieUrl: string | null; inDistanceMeters: number | null; outDistanceMeters: number | null;
  source: 'APP' | 'ADMIN'; note: string | null; status: AttendanceStatus;
};

export type HrBranchPoint = { id: string; code: string; name: string; timezone: string; latitude: number | null; longitude: number | null; radiusMeters: number };

export type TodayShift = {
  id: string; name: string; color: string; date: string; startAt: string; endAt: string; startTime: string; endTime: string;
  breakMinutes: number; graceMinutes: number; branch: HrBranchPoint; status: AttendanceStatus; attendance: AttendanceView | null;
};

export type AttendanceToday = {
  now: string;
  settings: { selfieRequired: boolean; rejectMockLocation: boolean; clockInWindowMinutes: number; allowUnscheduledClockIn: boolean };
  openAttendance: AttendanceView | null;
  nextShiftId: string | null;
  canClockIn: boolean;
  clockInBranch: HrBranchPoint | null;
  shifts: TodayShift[];
};

export type AttendanceRow = {
  key: string; date: string; user: { id: string; name: string }; branch: { id: string; code: string; name: string };
  shift: { id: string; name: string; color: string; startTime: string; endTime: string } | null;
  status: AttendanceStatus; leaveType: 'IZIN' | 'SAKIT' | 'CUTI' | null; attendance: AttendanceView | null;
};

export type MyShift = {
  id: string; branch: { id: string; code: string; name: string }; name: string; color: string; date: string;
  startTime: string; endTime: string; crossesMidnight: boolean; breakMinutes: number; note: string | null; attendanceStatus: AttendanceStatus;
};

export const minutesText = (minutes: number) => {
  if (!minutes) return '0 mnt';
  const hours = Math.floor(minutes / 60);
  return `${hours ? `${hours} jam ` : ''}${minutes % 60 ? `${minutes % 60} mnt` : ''}`.trim();
};

const timeFormatter = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' });
export const clockText = (iso: string) => timeFormatter.format(new Date(iso)).replace('.', ':');

const dayFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const dayText = (date: string) => dayFormatter.format(new Date(`${date}T00:00:00Z`));

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Great-circle distance in metres; only for showing the user where they stand, the server decides. */
export function distanceMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLng = radians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6_371_000 * Math.asin(Math.sqrt(h)));
}

export type RequestType = 'CORRECTION' | 'OVERTIME' | 'UNSCHEDULED' | 'LEAVE_IZIN' | 'LEAVE_SAKIT' | 'LEAVE_CUTI';
export type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export const leaveLabel: Record<string, string> = { IZIN: 'Izin', SAKIT: 'Sakit', CUTI: 'Cuti' };
export const requestStatusLabel: Record<RequestStatus, { label: string; color: string; background: string }> = {
  PENDING: { label: 'Menunggu', color: '#b4690e', background: '#fff4e0' },
  APPROVED: { label: 'Disetujui', color: '#07845f', background: '#e4f8ef' },
  REJECTED: { label: 'Ditolak', color: '#c2352b', background: '#fff0ef' },
  CANCELLED: { label: 'Dibatalkan', color: '#52657d', background: '#eef2f5' },
};

export type AttendanceRequest = {
  id: string; type: RequestType; typeLabel: string; status: RequestStatus; user: { id: string; name: string };
  dateFrom: string | null; dateTo: string | null; days: number | null; requestedClockInAt: string | null; requestedClockOutAt: string | null;
  reason: string; attachmentUrl: string | null;
  attendance: { id: string; clockInAt: string; clockOutAt: string | null; overtimeMinutes: number } | null;
  shift: { id: string; name: string; date: string; startTime: string; endTime: string; branchName: string } | null;
  decidedBy: { id: string; name: string } | null; decidedAt: string | null; decisionNote: string | null; createdAt: string;
};

/** One line describing what a request asks for. */
export function requestSummary(request: AttendanceRequest) {
  if (request.dateFrom && request.dateTo) return `${dayText(request.dateFrom)}${request.dateTo !== request.dateFrom ? ` – ${dayText(request.dateTo)}` : ''} (${request.days} hari)`;
  const shift = request.shift ? `${request.shift.name} ${dayText(request.shift.date)} ${request.shift.startTime}–${request.shift.endTime}` : 'Tanpa jadwal';
  if (request.type === 'OVERTIME') return `${shift} · lembur ${minutesText(request.attendance?.overtimeMinutes ?? 0)}`;
  if (request.type === 'UNSCHEDULED') return request.attendance ? `Masuk ${clockText(request.attendance.clockInAt)} tanpa jadwal` : 'Tanpa jadwal';
  return `${shift} · jadi ${request.requestedClockInAt ? clockText(request.requestedClockInAt) : 'tetap'}–${request.requestedClockOutAt ? clockText(request.requestedClockOutAt) : 'tetap'}`;
}
