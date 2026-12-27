"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { formatCurrency, formatCurrencyCompact } from "@/lib/utils";

interface ChartPoint {
  date: string;
  label: string;
  credit: number;
  payment: number;
}

export function DashboardChart({ data }: { data: ChartPoint[] }) {
  const hasAnyValue = data.some((d) => d.credit > 0 || d.payment > 0);

  if (!hasAnyValue) {
    return (
      <div className="flex h-60 items-center justify-center rounded-xl bg-canvas/70 text-xs sm:text-sm text-ink-muted">
        No credit sales or payments recorded in this period yet.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 6, left: -12, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e4ebe7" vertical={false} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "#6c807b" }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fontSize: 11, fill: "#6c807b" }}
            tickFormatter={(v) => formatCurrencyCompact(v)}
          />
          <Tooltip
            cursor={{ fill: "#f0f5f3" }}
            contentStyle={{
              backgroundColor: "#ffffff",
              border: "1px solid #dce4e0",
              borderRadius: "12px",
              fontSize: "12px",
              boxShadow: "0 8px 24px -6px rgba(16, 32, 29, 0.12)",
            }}
            formatter={(value, name) => [
              formatCurrency(Number(value ?? 0)),
              name === "credit" ? "Credit Sales" : "Collected",
            ]}
          />
          <Bar
            dataKey="credit"
            name="credit"
            fill="#e11d48"
            radius={[5, 5, 0, 0]}
            maxBarSize={24}
          />
          <Bar
            dataKey="payment"
            name="payment"
            fill="#0f766e"
            radius={[5, 5, 0, 0]}
            maxBarSize={24}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
