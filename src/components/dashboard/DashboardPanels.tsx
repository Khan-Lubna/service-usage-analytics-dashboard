"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  CleaningSummary,
  ProcessedServiceUsageRecord,
} from "../../serviceUsage";

export interface ServiceMetric {
  service: string;
  recordCount: number;
  requests: number;
  errors: number;
  errorRate: number;
  averageLatency: number | null;
  validCost: number;
}

interface KpiCardProps {
  label: string;
  value: string;
  detail: string;
  tone: "indigo" | "rose" | "sky" | "emerald";
  icon: string;
}

const toneStyles = {
  indigo: { icon: "bg-indigo-50 text-indigo-600", accent: "bg-indigo-500" },
  rose: { icon: "bg-rose-50 text-rose-600", accent: "bg-rose-500" },
  sky: { icon: "bg-sky-50 text-sky-600", accent: "bg-sky-500" },
  emerald: { icon: "bg-emerald-50 text-emerald-600", accent: "bg-emerald-500" },
};

export function KpiCard({ label, value, detail, tone, icon }: KpiCardProps) {
  return (
    <article className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.035)]">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">{value}</p>
          <p className="mt-2 text-xs font-medium text-slate-400">{detail}</p>
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-semibold ${toneStyles[tone].icon}`}>
          {icon}
        </span>
      </div>
      <div className={`absolute bottom-0 left-0 h-0.5 w-full opacity-70 ${toneStyles[tone].accent}`} />
    </article>
  );
}

interface TrendPoint {
  date: string;
  label: string;
  requests: number;
}

function formatCompact(value: number): string {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function formatDateLabel(date: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${date}T00:00:00Z`));
}

export function UsageTrendChart({
  records,
  selectedService,
}: {
  records: readonly ProcessedServiceUsageRecord[];
  selectedService: string;
}) {
  const chartData = useMemo<TrendPoint[]>(() => {
    const requestsByDate = new Map<string, number>();
    for (const record of records) {
      requestsByDate.set(record.date, (requestsByDate.get(record.date) ?? 0) + record.requests);
    }
    return [...requestsByDate.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([date, requests]) => ({ date, label: formatDateLabel(date), requests }));
  }, [records]);

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Daily request volume</h2>
          <p className="mt-1 text-sm text-slate-500">
            {selectedService === "all" ? "Requests across all services" : `Requests for ${selectedService}`}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700">
          <span className="h-2 w-2 rounded-full bg-indigo-500" />
          {chartData.length} days
        </div>
      </div>
      {chartData.length === 0 ? (
        <div className="flex h-[270px] items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-400">
          No trend data for this selection.
        </div>
      ) : (
        <div className="h-[270px] w-full" role="img" aria-label="Daily request volume trend chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="requestFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366f1" stopOpacity={0.2} />
                  <stop offset="100%" stopColor="#6366f1" stopOpacity={0.015} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#edf0f5" strokeDasharray="3 5" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                interval="preserveStartEnd"
                minTickGap={25}
                tickMargin={12}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={formatCompact}
                width={50}
              />
              <Tooltip
                cursor={{ stroke: "#c7d2fe", strokeDasharray: "4 4" }}
                contentStyle={{ border: "1px solid #e2e8f0", borderRadius: 12, boxShadow: "0 8px 24px rgba(15,23,42,.10)" }}
                formatter={(value) => [new Intl.NumberFormat("en-US").format(Number(value)), "Requests"]}
                labelFormatter={(label) => `${label}, 2026`}
              />
              <Area
                type="monotone"
                dataKey="requests"
                stroke="#4f46e5"
                strokeWidth={2.5}
                fill="url(#requestFill)"
                activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff", fill: "#4f46e5" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function InsightsPanel({ services }: { services: readonly ServiceMetric[] }) {
  const highestErrorRate = [...services].sort((a, b) => b.errorRate - a.errorRate)[0];
  const highestRequests = [...services].sort((a, b) => b.requests - a.requests)[0];

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Automatic insights</h2>
          <p className="mt-1 text-sm text-slate-500">Calculated from service-level API metrics</p>
        </div>
        <span className="rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-700">OCT ’26</span>
      </div>
      {services.length === 0 ? (
        <div className="flex h-56 items-center justify-center text-sm text-slate-400">Service insights are not available.</div>
      ) : (
        <div className="space-y-3">
          <InsightCard
            eyebrow="Highest error rate"
            service={highestErrorRate.service}
            value={`${highestErrorRate.errorRate.toFixed(2)}%`}
            note={`${new Intl.NumberFormat("en-US").format(highestErrorRate.errors)} errors across ${new Intl.NumberFormat("en-US").format(highestErrorRate.requests)} requests`}
            tone="rose"
          />
          <InsightCard
            eyebrow="Highest request volume"
            service={highestRequests.service}
            value={new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(highestRequests.requests)}
            note={`${new Intl.NumberFormat("en-US").format(highestRequests.recordCount)} daily records in the period`}
            tone="indigo"
          />
        </div>
      )}
      <p className="mt-4 border-t border-slate-100 pt-4 text-xs leading-5 text-slate-400">
        Insights compare all services, even when the dashboard filter is active.
      </p>
    </section>
  );
}

function InsightCard({
  eyebrow,
  service,
  value,
  note,
  tone,
}: {
  eyebrow: string;
  service: string;
  value: string;
  note: string;
  tone: "rose" | "indigo";
}) {
  const colors = tone === "rose"
    ? "border-rose-100 bg-rose-50/60 text-rose-700"
    : "border-indigo-100 bg-indigo-50/60 text-indigo-700";
  return (
    <div className={`rounded-xl border p-4 ${colors}`}>
      <p className="text-xs font-semibold uppercase tracking-wider opacity-75">{eyebrow}</p>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <p className="truncate text-sm font-semibold text-slate-900">{service}</p>
        <p className="shrink-0 text-xl font-semibold tracking-tight">{value}</p>
      </div>
      <p className="mt-1.5 text-xs leading-5 text-slate-500">{note}</p>
    </div>
  );
}

export function ServicePerformanceTable({
  services,
  loading,
}: {
  services: readonly ServiceMetric[];
  loading: boolean;
}) {
  const maximumErrorRate = Math.max(...services.map((service) => service.errorRate), 0);
  const formatCurrency = (value: number) => new Intl.NumberFormat("en-US", {
    style: "currency", currency: "USD", maximumFractionDigits: 2,
  }).format(value);

  return (
    <section className="mb-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_12px_rgba(15,23,42,0.035)]">
      <div className="flex flex-wrap items-end justify-between gap-2 px-5 pb-4 pt-5 sm:px-6">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Service performance</h2>
          <p className="mt-1 text-sm text-slate-500">Daily metrics aggregated for the selected reporting period.</p>
        </div>
        <span className="text-xs font-medium text-slate-400">{services.length} {services.length === 1 ? "service" : "services"}</span>
      </div>
      {loading ? (
        <div className="h-44 animate-pulse border-t border-slate-100 bg-slate-50" />
      ) : services.length === 0 ? (
        <div className="border-t border-slate-100 px-6 py-12 text-center text-sm text-slate-400">No service metrics available.</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left">
            <thead>
              <tr className="border-y border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-6 py-3.5">Service</th>
                <th className="px-4 py-3.5 text-right">Requests</th>
                <th className="px-4 py-3.5 text-right">Errors</th>
                <th className="px-4 py-3.5">Error rate</th>
                <th className="px-4 py-3.5 text-right">Avg. latency</th>
                <th className="px-6 py-3.5 text-right">Valid cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {services.map((service, index) => (
                <tr key={service.service} className="transition hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-6 py-4">
                    <div className="flex items-center gap-3">
                      <span className={`h-2.5 w-2.5 rounded-full ${index % 3 === 0 ? "bg-indigo-500" : index % 3 === 1 ? "bg-sky-500" : "bg-violet-400"}`} />
                      <span className="text-sm font-semibold text-slate-800">{service.service}</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right text-sm font-medium tabular-nums text-slate-700">{new Intl.NumberFormat("en-US").format(service.requests)}</td>
                  <td className="whitespace-nowrap px-4 py-4 text-right text-sm tabular-nums text-slate-600">{new Intl.NumberFormat("en-US").format(service.errors)}</td>
                  <td className="min-w-36 px-4 py-4">
                    <div className="flex items-center gap-2.5">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-rose-400" style={{ width: `${maximumErrorRate === 0 ? 0 : Math.max(4, service.errorRate / maximumErrorRate * 100)}%` }} />
                      </div>
                      <span className="text-xs font-semibold tabular-nums text-slate-600">{service.errorRate.toFixed(2)}%</span>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-right text-sm tabular-nums text-slate-600">{service.averageLatency === null ? "—" : `${service.averageLatency.toFixed(0)} ms`}</td>
                  <td className="whitespace-nowrap px-6 py-4 text-right text-sm font-semibold tabular-nums text-slate-800">{formatCurrency(service.validCost)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="flex items-center gap-2 border-t border-slate-100 px-6 py-3 text-xs text-slate-400">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-indigo-400" />
        Potential duplicate records are retained in these totals.
      </div>
    </section>
  );
}

export function DataQualityPanel({ summary }: { summary: CleaningSummary }) {
  const issues = [
    {
      label: "Potential duplicate records",
      value: summary.potentialDuplicateRecords,
      detail: "Preserved and flagged for review",
      tone: "amber" as const,
    },
    {
      label: "Missing latency values",
      value: summary.missingValuesByField.p95_ms,
      detail: "Excluded from latency averages",
      tone: "amber" as const,
    },
    {
      label: "Invalid cost records",
      value: summary.invalidCostRecords,
      detail: "Excluded from valid cost totals",
      tone: "rose" as const,
    },
  ];

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_12px_rgba(15,23,42,0.035)] sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Data quality</h2>
          <p className="mt-1 text-sm text-slate-500">Processing and validation for the full reporting dataset.</p>
        </div>
        <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">Source data preserved</span>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {issues.map((issue) => (
          <QualityIssue key={issue.label} {...issue} />
        ))}
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-3 xl:grid-cols-5">
        <SummaryValue label="Input records" value={summary.inputRecords} />
        <SummaryValue label="Processed records" value={summary.outputRecords} />
        <SummaryValue label="Exact duplicates removed" value={summary.exactDuplicatesRemoved} />
        <SummaryValue label="Service names normalized" value={summary.serviceNamesNormalized} />
        <SummaryValue label="Records with missing values" value={summary.recordsWithMissingValues} />
      </div>
    </section>
  );
}

function QualityIssue({
  label,
  value,
  detail,
  tone,
}: {
  label: string;
  value: number;
  detail: string;
  tone: "amber" | "rose";
}) {
  const color = tone === "rose"
    ? "border-rose-100 bg-rose-50/60 text-rose-700"
    : "border-amber-100 bg-amber-50/60 text-amber-700";
  return (
    <div className={`flex items-start justify-between gap-3 rounded-xl border p-4 ${color}`}>
      <div>
        <p className="text-sm font-semibold text-slate-800">{label}</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
      </div>
      <span className="rounded-lg bg-white/80 px-2.5 py-1 text-lg font-semibold tabular-nums shadow-sm">{value}</span>
    </div>
  );
}

function SummaryValue({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-slate-800">{new Intl.NumberFormat("en-US").format(value)}</p>
    </div>
  );
}
