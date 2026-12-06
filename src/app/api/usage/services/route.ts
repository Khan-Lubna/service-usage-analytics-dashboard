import { groupUsageByService } from "../../../../serviceUsage";
import { usageRecords } from "../../../../lib/usageData";

export function GET(): Response {
  const grouped = groupUsageByService(usageRecords);
  const data = Object.entries(grouped).map(([service, metrics]) => ({
    service,
    recordCount: metrics.records,
    requests: metrics.requests,
    errors: metrics.errors,
    errorRate: metrics.errorRate,
    averageLatency: metrics.averageP95Latency,
    validCost: metrics.validCost,
  }));

  return Response.json({ data });
}
