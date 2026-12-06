/** Raw shape of one record in service-usage.json. */
export interface ServiceUsageRecord {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number;
}

export interface ProcessedServiceUsageRecord extends ServiceUsageRecord {
  /** True when another non-identical record shares this date/service/region. */
  potentialDuplicate: boolean;
  /** Negative costs remain visible but are excluded from valid cost totals. */
  invalidCost: boolean;
}

export interface CleaningSummary {
  inputRecords: number;
  outputRecords: number;
  exactDuplicatesRemoved: number;
  serviceNamesNormalized: number;
  potentialDuplicateRecords: number;
  invalidCostRecords: number;
  recordsWithMissingValues: number;
  missingValuesByField: Record<keyof ServiceUsageRecord, number>;
}

export interface ProcessedServiceUsage {
  records: ProcessedServiceUsageRecord[];
  summary: CleaningSummary;
}

export interface UsageAggregate {
  records: number;
  requests: number;
  errors: number;
  errorRate: number;
  averageP95Latency: number | null;
  validCost: number;
}

const FIELDS: (keyof ServiceUsageRecord)[] = [
  "date",
  "service",
  "region",
  "requests",
  "errors",
  "p95_ms",
  "cost_usd",
];

function isMissing(value: unknown): boolean {
  return value === null || value === undefined || value === "";
}

function exactRecordKey(record: ServiceUsageRecord): string {
  // Explicit field order makes duplicate detection independent of object key order.
  return JSON.stringify(FIELDS.map((field) => record[field]));
}

function duplicateKey(record: ServiceUsageRecord): string {
  return JSON.stringify([record.date, record.service, record.region]);
}

/** Normalize service names, remove exact duplicates, and flag data-quality issues. */
export function processServiceUsage(
  input: readonly ServiceUsageRecord[],
): ProcessedServiceUsage {
  const unique: ServiceUsageRecord[] = [];
  const exactKeys = new Set<string>();
  let exactDuplicatesRemoved = 0;
  let serviceNamesNormalized = 0;
  let recordsWithMissingValues = 0;
  const missingValuesByField: CleaningSummary["missingValuesByField"] = {
    date: 0,
    service: 0,
    region: 0,
    requests: 0,
    errors: 0,
    p95_ms: 0,
    cost_usd: 0,
  };

  for (const source of input) {
    const original = { ...source };
    let hasMissingValue = false;
    for (const field of FIELDS) {
      if (isMissing(original[field])) {
        missingValuesByField[field] += 1;
        hasMissingValue = true;
      }
    }
    if (hasMissingValue) recordsWithMissingValues += 1;

    const key = exactRecordKey(original);
    if (exactKeys.has(key)) {
      exactDuplicatesRemoved += 1;
      continue;
    }
    exactKeys.add(key);

    const normalizedService = original.service.trim().toLowerCase();
    if (normalizedService !== original.service) serviceNamesNormalized += 1;
    unique.push({ ...original, service: normalizedService });
  }

  const combinationCounts = new Map<string, number>();
  for (const record of unique) {
    const key = duplicateKey(record);
    combinationCounts.set(key, (combinationCounts.get(key) ?? 0) + 1);
  }

  let potentialDuplicateRecords = 0;
  let invalidCostRecords = 0;
  const records = unique.map((record): ProcessedServiceUsageRecord => {
    const potentialDuplicate = (combinationCounts.get(duplicateKey(record)) ?? 0) > 1;
    const invalidCost = record.cost_usd < 0;
    if (potentialDuplicate) potentialDuplicateRecords += 1;
    if (invalidCost) invalidCostRecords += 1;
    return { ...record, potentialDuplicate, invalidCost };
  });

  return {
    records,
    summary: {
      inputRecords: input.length,
      outputRecords: records.length,
      exactDuplicatesRemoved,
      serviceNamesNormalized,
      potentialDuplicateRecords,
      invalidCostRecords,
      recordsWithMissingValues,
      missingValuesByField,
    },
  };
}

/** Sum request counts across every processed record, including potential duplicates. */
export function calculateTotalRequests(
  records: readonly ProcessedServiceUsageRecord[],
): number {
  return records.reduce((total, record) => total + record.requests, 0);
}

/** Sum error counts across every processed record, including potential duplicates. */
export function calculateTotalErrors(
  records: readonly ProcessedServiceUsageRecord[],
): number {
  return records.reduce((total, record) => total + record.errors, 0);
}

/** Return total errors / total requests * 100; returns zero when there are no requests. */
export function calculateOverallErrorRate(
  records: readonly ProcessedServiceUsageRecord[],
): number {
  const requests = calculateTotalRequests(records);
  return requests === 0 ? 0 : (calculateTotalErrors(records) / requests) * 100;
}

/** Average non-null p95 values; returns null when every latency value is missing. */
export function calculateAverageP95Latency(
  records: readonly ProcessedServiceUsageRecord[],
): number | null {
  const latencies = records
    .map((record) => record.p95_ms)
    .filter((value): value is number => value !== null && value !== undefined);
  if (latencies.length === 0) return null;
  return latencies.reduce((total, value) => total + value, 0) / latencies.length;
}

/** Sum costs while excluding records flagged as invalid for negative cost. */
export function calculateTotalValidCost(
  records: readonly ProcessedServiceUsageRecord[],
): number {
  return records.reduce(
    (total, record) => total + (record.invalidCost ? 0 : record.cost_usd),
    0,
  );
}

function aggregate(records: readonly ProcessedServiceUsageRecord[]): UsageAggregate {
  const requests = calculateTotalRequests(records);
  return {
    records: records.length,
    requests,
    errors: calculateTotalErrors(records),
    errorRate: calculateOverallErrorRate(records),
    averageP95Latency: calculateAverageP95Latency(records),
    validCost: calculateTotalValidCost(records),
  };
}

/** Group usage by normalized service name. Potential duplicates remain included. */
export function groupUsageByService(
  records: readonly ProcessedServiceUsageRecord[],
): Record<string, UsageAggregate> {
  const groups = new Map<string, ProcessedServiceUsageRecord[]>();
  for (const record of records) {
    const group = groups.get(record.service) ?? [];
    group.push(record);
    groups.set(record.service, group);
  }
  return Object.fromEntries(
    [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, group]) => [key, aggregate(group)]),
  );
}

/** Group usage by date. Potential duplicates remain included. */
export function groupUsageByDate(
  records: readonly ProcessedServiceUsageRecord[],
): Record<string, UsageAggregate> {
  const groups = new Map<string, ProcessedServiceUsageRecord[]>();
  for (const record of records) {
    const group = groups.get(record.date) ?? [];
    group.push(record);
    groups.set(record.date, group);
  }
  return Object.fromEntries(
    [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, group]) => [key, aggregate(group)]),
  );
}
