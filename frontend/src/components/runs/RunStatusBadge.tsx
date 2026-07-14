import { Badge } from "@/components/ui/badge";
import { RunStatus } from "@/types";

interface RunStatusBadgeProps {
  status: RunStatus;
}

export function RunStatusBadge({ status }: RunStatusBadgeProps) {
  const normalized = status.toLowerCase() as RunStatus;

  switch (normalized) {
    case RunStatus.COMPLETED:
      return <Badge variant="success">Completed</Badge>;
    case RunStatus.FAILED:
      return <Badge variant="error">Failed</Badge>;
    case RunStatus.RUNNING:
      return <Badge variant="info" className="animate-pulse">Running</Badge>;
    case RunStatus.PENDING:
      return <Badge variant="warning">Pending</Badge>;
    case RunStatus.CANCELLED:
      return <Badge variant="secondary">Cancelled</Badge>;
    default:
      return <Badge variant="secondary">{status}</Badge>;
  }
}
