import {
  calculateAverageP95Latency,
  calculateOverallErrorRate,
  calculateTotalErrors,
  calculateTotalRequests,
  calculateTotalValidCost,
} from "../../../../serviceUsage";
import { usageCleaningSummary, usageRecords } from "../../../../lib/usageData";

export function GET(): Response {
  return Response.json({
    data: {
      totalRequests: calculateTotalRequests(usageRecords),
      totalErrors: calculateTotalErrors(usageRecords),
      errorRate: calculateOverallErrorRate(usageRecords),
      averageP95Latency: calculateAverageP95Latency(usageRecords),
      totalValidCost: calculateTotalValidCost(usageRecords),
      cleaningSummary: usageCleaningSummary,
    },
  });
}
