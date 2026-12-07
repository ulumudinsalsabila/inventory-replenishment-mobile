import { AttendanceList } from '../../components/attendance-list';

/** Admin: who is in, late, absent or not yet clocked in today, with selfies. */
export default function AttendanceTodayScreen() {
  return <AttendanceList scope="today" />;
}
