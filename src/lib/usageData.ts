import rawUsage from "../../service-usage.json";
import {
  processServiceUsage,
  type ServiceUsageRecord,
} from "../serviceUsage";

// Process once per server module instance and leave the source JSON untouched.
const processedUsage = processServiceUsage(rawUsage as ServiceUsageRecord[]);

export const usageRecords = processedUsage.records;
export const usageCleaningSummary = processedUsage.summary;
