"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";

interface ScoreData {
  score: number;
  grade: string;
  label: string;
  color: string;
  details: Record<string, { score: number; weight: string }>;
  descriptions: Record<string, string>;
  metrics: Record<string, string>;
}

export function HealthScoreCard() {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [data, setData] = useState<ScoreData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/health-score")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="h-[280px] animate-pulse rounded-2xl bg-muted" />;
  }
  if (!data) return null;

  const gradeColors: Record<string, string> = {
    A: "text-green-500",
    B: "text-blue-500",
    C: "text-yellow-500",
    D: "text-orange-500",
    E: "text-red-500",
  };

  const gradeBgs: Record<string, string> = {
    A: "bg-green-500/10",
    B: "bg-blue-500/10",
    C: "bg-yellow-500/10",
    D: "bg-orange-500/10",
    E: "bg-red-500/10",
  };

  const details = [
    { key: "savingsRate", label: "储蓄率", metric: data.metrics.savingsRate, icon: "💰" },
    { key: "budgetAdherence", label: "预算执行", metric: data.metrics.budgetAdherence, icon: "🎯" },
    { key: "dailyAllowance", label: "日均可用", metric: data.metrics.dailyAllowance, icon: "💳" },
    { key: "expenseStability", label: "支出稳定", metric: data.metrics.expenseStability, icon: "📊" },
    { key: "emergencyFund", label: "应急储备", metric: data.metrics.emergencyFund, icon: "🛡️" },
  ];

  return (
    <Card className="h-full">
      <CardContent className="p-5">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-medium">财务健康评分</h3>
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${gradeColors[data.grade]} ${gradeBgs[data.grade]}`}>
            {data.grade} · {data.label}
          </span>
        </div>

        {/* Score + details side by side */}
        <div className="flex items-start gap-5">
          {/* Score circle */}
          <div className="relative flex shrink-0 items-center justify-center">
            <svg className="h-24 w-24 -rotate-90" viewBox="0 0 96 96">
              <circle cx="48" cy="48" r="42" fill="none" stroke="oklch(0.922 0 0)" strokeWidth="6" />
              <circle
                cx="48"
                cy="48"
                r="42"
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={`${(data.score / 100) * 263.9} 263.9`}
                className={gradeColors[data.grade]}
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className={`text-2xl font-bold ${gradeColors[data.grade]}`}>{data.score}</span>
              <span className="text-[10px] font-medium text-muted-foreground">/ 100</span>
            </div>
          </div>

          {/* Detail metrics */}
          <div className="flex-1 space-y-2.5">
            {details.map((d) => {
              const detail = data.details[d.key];
              return (
                <div key={d.key} className="flex items-center gap-2 relative cursor-pointer"
                  onMouseEnter={() => setHoveredKey(d.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                >
                  <span className="text-xs">{d.icon}</span>
                  <span className="w-14 text-xs text-muted-foreground underline decoration-dotted underline-offset-2">{d.label}</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-foreground/60 transition-all"
                      style={{ width: `${detail?.score || 0}%` }}
                    />
                  </div>
                  <span className="w-16 text-right text-xs tabular-nums text-muted-foreground">
                    {d.metric}
                  </span>
                  {hoveredKey === d.key && data.descriptions?.[d.key] && (
                    <div className="absolute -top-1 left-6 z-10 w-56 -translate-y-full rounded-xl border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm">
                      {data.descriptions[d.key]}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
