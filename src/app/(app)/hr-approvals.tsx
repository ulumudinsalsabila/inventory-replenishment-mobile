import { RequestList } from '../../components/request-list';

/** Admin inbox: pending requests to approve or reject. */
export default function ApprovalsScreen() {
  return <RequestList mode="approvals" />;
}
