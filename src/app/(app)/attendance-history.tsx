import { AttendanceList } from '../../components/attendance-list';

/** The employee's own attendance, last 30 days. */
export default function AttendanceHistoryScreen() {
  return <AttendanceList scope="me" />;
}
