"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  CleaningSummary,
  ProcessedServiceUsageRecord,
} from "../../serviceUsage";
import {
  DataQualityPanel,
  InsightsPanel,
  KpiCard,
  ServicePerformanceTable,
  UsageTrendChart,
  type ServiceMetric,
} from "./DashboardPanels";

interface ApiResponse<T> {
  data: T;
  count?: number;
  error?: { message?: string };
}

interface DashboardSummary {
  totalRequests: number;
  totalErrors: number;
  errorRate: number;
  averageP95Latency: number | null;
  totalValidCost: number;
  cleaningSummary: CleaningSummary;
}

interface DashboardData {
  records: ProcessedServiceUsageRecord[];
  summary: DashboardSummary;
  services: ServiceMetric[];
}

async function readApiData<T>(response: Response): Promise<T> {
  const body = (await response.json()) as ApiResponse<T>;
  if (!response.ok) {
    throw new Error(body.error?.message ?? "The dashboard data could not be loaded.");
  }
  return body.data;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(value);
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

export default function Dashboard() {
  const [selectedService, setSelectedService] = useState("all");
  const [reloadKey, setReloadKey] = useState(0);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;

    async function loadDashboard() {
      setLoading(true);
      setError(null);
      try {
        const usageUrl =
          selectedService === "all"
            ? "/api/usage"
            : `/api/usage?service=${encodeURIComponent(selectedService)}`;
        const [usageResponse, summaryResponse, servicesResponse] = await Promise.all([
          fetch(usageUrl, { signal, cache: "no-store" }),
          fetch("/api/usage/summary", { signal, cache: "no-store" }),
          fetch("/api/usage/services", { signal, cache: "no-store" }),
        ]);
        const [records, summary, services] = await Promise.all([
          readApiData<ProcessedServiceUsageRecord[]>(usageResponse),
          readApiData<DashboardSummary>(summaryResponse),
          readApiData<ServiceMetric[]>(servicesResponse),
        ]);

        if (!signal.aborted) setData({ records, summary, services });
      } catch (reason) {
        if (!signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Unexpected dashboard error.");
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    }

    void loadDashboard();
    return () => controller.abort();
  }, [selectedService, reloadKey]);

  const filteredServiceMetrics = useMemo(() => {
    if (!data) return [];
    return selectedService === "all"
      ? data.services
      : data.services.filter((service) => service.service === selectedService);
  }, [data, selectedService]);

  const selectedMetrics = selectedService === "all" ? null : filteredServiceMetrics[0];
  const totalRequests = selectedService === "all"
    ? data?.summary.totalRequests ?? 0
    : selectedMetrics?.requests ?? 0;
  const totalErrors = selectedService === "all"
    ? data?.summary.totalErrors ?? 0
    : selectedMetrics?.errors ?? 0;
  const errorRate = selectedService === "all"
    ? data?.summary.errorRate ?? 0
    : selectedMetrics?.errorRate ?? 0;
  const averageLatency = selectedService === "all"
    ? data?.summary.averageP95Latency ?? null
    : selectedMetrics?.averageLatency ?? null;
  const validCost = selectedService === "all"
    ? data?.summary.totalValidCost ?? 0
    : selectedMetrics?.validCost ?? 0;

  return (
    <main className="min-h-screen bg-[#f5f7fb] pb-12 text-slate-900">
      <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
        <header className="mb-8 flex flex-col justify-between gap-5 border-b border-slate-200/80 pb-7 sm:flex-row sm:items-end">
          <div>
            <div className="mb-4 flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 shadow-sm shadow-indigo-200">
                <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
                  <path d="M4 16.5 9 11l3.5 3.5L20 6.5" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M15.5 6.5H20v4.5" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <span className="text-sm font-semibold tracking-wide text-slate-700">SERVICE ANALYTICS</span>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              Service Usage Overview
            </h1>
            <p className="mt-2 text-sm text-slate-500 sm:text-base">
              Usage, reliability, and cost across the October 2026 reporting period.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              October 1–30, 2026
            </div>
            <label className="sr-only" htmlFor="service-filter">Filter by service</label>
            <div className="relative">
              <select
                id="service-filter"
                value={selectedService}
                onChange={(event) => setSelectedService(event.target.value)}
                disabled={!data || loading}
                className="min-w-44 appearance-none rounded-xl border border-slate-200 bg-white py-2.5 pl-3.5 pr-10 text-sm font-semibold text-slate-700 shadow-sm outline-none transition focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:opacity-60"
              >
                <option value="all">All Services</option>
                {data?.services.map(({ service }) => (
                  <option key={service} value={service}>{service}</option>
                ))}
              </select>
              <svg viewBox="0 0 20 20" fill="none" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true">
                <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
          </div>
        </header>

        {error ? (
          <section className="rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-sm" role="alert">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <span className="text-xl font-semibold">!</span>
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Unable to load dashboard</h2>
            <p className="mt-1 text-sm text-slate-500">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              Try again
            </button>
          </section>
        ) : loading || !data ? (
          <DashboardLoading />
        ) : (
          <>
            <section aria-label="Key performance indicators" className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard label="Total Requests" value={formatNumber(totalRequests)} detail={selectedService === "all" ? "Across all services" : selectedService} tone="indigo" icon="↗" />
              <KpiCard label="Total Errors" value={formatNumber(totalErrors)} detail={`${errorRate.toFixed(2)}% error rate`} tone="rose" icon="!" />
              <KpiCard label="Average P95 Latency" value={averageLatency === null ? "—" : `${averageLatency.toFixed(0)} ms`} detail="Reported latency values" tone="sky" icon="◷" />
              <KpiCard label="Total Valid Cost" value={formatCurrency(validCost)} detail="Excludes invalid negative costs" tone="emerald" icon="$" />
            </section>

            <section className="mb-6 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,0.9fr)]">
              <UsageTrendChart records={data.records} selectedService={selectedService} />
              <InsightsPanel services={data.services} />
            </section>

            <ServicePerformanceTable services={filteredServiceMetrics} loading={loading} />
            <DataQualityPanel summary={data.summary.cleaningSummary} />

            {data.records.length === 0 && (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                <p className="font-semibold text-slate-700">No usage records found</p>
                <p className="mt-1 text-sm text-slate-500">There is no data for this selection in the reporting period.</p>
              </div>
            )}
          </>
        )}

        <footer className="mt-8 flex flex-col justify-between gap-2 border-t border-slate-200/80 pt-5 text-xs text-slate-400 sm:flex-row">
          <span>Service Usage Analytics</span>
          <span>Reporting period: October 2026 · Source: processed service usage data</span>
        </footer>
      </div>
    </main>
  );
}

function DashboardLoading() {
  return (
    <div className="animate-pulse space-y-6" aria-label="Loading dashboard" aria-busy="true">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-36 rounded-2xl bg-white shadow-sm" />)}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(300px,0.9fr)]">
        <div className="h-[360px] rounded-2xl bg-white shadow-sm" />
        <div className="h-[360px] rounded-2xl bg-white shadow-sm" />
      </div>
      <div className="h-72 rounded-2xl bg-white shadow-sm" />
    </div>
  );
}
