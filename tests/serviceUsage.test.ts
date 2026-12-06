import { describe, expect, it } from "vitest";
import {
  calculateAverageP95Latency,
  calculateOverallErrorRate,
  calculateTotalValidCost,
  groupUsageByDate,
  groupUsageByService,
  processServiceUsage,
  type ServiceUsageRecord,
} from "../src/serviceUsage";

function record(overrides: Partial<ServiceUsageRecord> = {}): ServiceUsageRecord {
  return {
    date: "2026-10-01",
    service: "auth-api",
    region: "ap-south-1",
    requests: 100,
    errors: 5,
    p95_ms: 80,
    cost_usd: 10,
    ...overrides,
  };
}

describe("processServiceUsage", () => {
  it("removes exact duplicate records", () => {
    const result = processServiceUsage([record(), record()]);

    expect(result.records).toHaveLength(1);
    expect(result.summary.exactDuplicatesRemoved).toBe(1);
  });

  it("normalizes service names by trimming whitespace and lowercasing", () => {
    const result = processServiceUsage([record({ service: "  Payments-API " })]);

    expect(result.records[0].service).toBe("payments-api");
    expect(result.summary.serviceNamesNormalized).toBe(1);
  });

  it("preserves and flags non-identical date/service/region duplicates", () => {
    const result = processServiceUsage([
      record(),
      record({ requests: 120, errors: 8 }),
    ]);

    expect(result.records).toHaveLength(2);
    expect(result.records.every((item) => item.potentialDuplicate)).toBe(true);
    expect(result.summary.potentialDuplicateRecords).toBe(2);
  });

  it("preserves missing latency and excludes it from averages", () => {
    const result = processServiceUsage([
      record({ p95_ms: null }),
      record({ date: "2026-10-02", p95_ms: 100 }),
    ]);

    expect(result.records[0].p95_ms).toBeNull();
    expect(calculateAverageP95Latency(result.records)).toBe(100);
    expect(result.summary.recordsWithMissingValues).toBe(1);
    expect(result.summary.missingValuesByField.p95_ms).toBe(1);
  });

  it("excludes negative costs from valid cost totals and flags the record", () => {
    const result = processServiceUsage([
      record({ cost_usd: 10 }),
      record({ date: "2026-10-02", cost_usd: -3 }),
    ]);

    expect(result.records[1].cost_usd).toBe(-3);
    expect(result.records[1].invalidCost).toBe(true);
    expect(calculateTotalValidCost(result.records)).toBe(10);
    expect(result.summary.invalidCostRecords).toBe(1);
  });

  it("calculates error rate as total errors divided by requests times 100", () => {
    const result = processServiceUsage([
      record({ requests: 100, errors: 5 }),
      record({ date: "2026-10-02", requests: 300, errors: 15 }),
    ]);

    expect(calculateOverallErrorRate(result.records)).toBe(5);
  });

  it("handles an empty dataset", () => {
    const result = processServiceUsage([]);

    expect(result.records).toEqual([]);
    expect(result.summary.inputRecords).toBe(0);
    expect(result.summary.outputRecords).toBe(0);
    expect(calculateAverageP95Latency(result.records)).toBeNull();
    expect(calculateOverallErrorRate(result.records)).toBe(0);
    expect(calculateTotalValidCost(result.records)).toBe(0);
    expect(groupUsageByService(result.records)).toEqual({});
    expect(groupUsageByDate(result.records)).toEqual({});
  });

  it("groups records by normalized service and date with correct aggregates", () => {
    const result = processServiceUsage([
      record({ service: " Auth-API ", requests: 100, errors: 5, p95_ms: 80, cost_usd: 10 }),
      record({ date: "2026-10-02", service: "auth-api", requests: 300, errors: 15, p95_ms: 100, cost_usd: 20 }),
      record({ date: "2026-10-01", service: "search", requests: 50, errors: 10, p95_ms: 200, cost_usd: 5 }),
    ]);

    expect(groupUsageByService(result.records)["auth-api"]).toEqual({
      records: 2,
      requests: 400,
      errors: 20,
      errorRate: 5,
      averageP95Latency: 90,
      validCost: 30,
    });
    expect(groupUsageByDate(result.records)["2026-10-01"]).toEqual({
      records: 2,
      requests: 150,
      errors: 15,
      errorRate: 10,
      averageP95Latency: 140,
      validCost: 15,
    });
  });
});
