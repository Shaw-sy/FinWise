"use client";

import { useEffect, useState } from "react";
import { DailyAllowanceCard } from "@/components/dashboard/daily-allowance-card";

export function DashboardAllowance({ period }: { period?: string }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/daily-allowance?period=${period || "month"}`)
      .then((r) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [period]);

  if (loading) {
    return (
      <div className="h-32 animate-pulse rounded-xl bg-muted" />
    );
  }

  return <DailyAllowanceCard data={data} />;
}
