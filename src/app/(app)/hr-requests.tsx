import { RequestList } from '../../components/request-list';

/** The employee's own leave/correction/overtime requests. */
export default function MyRequestsScreen() {
  return <RequestList mode="mine" />;
}
