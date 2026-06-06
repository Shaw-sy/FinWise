"use client";

import { cn } from "@/lib/utils";

interface DailyAllowanceData {
  remainingPerDay: number;
  daysRemaining: number;
  currentDay: number;
  daysInPeriod: number;
  period: string;
  livingMoney: number;
  periodExpense: number;
  totalBalance: number;
  state: "overdrawn" | "empty" | "low" | "caution" | "good";
  usedPercentage: number;
  budgetPerDay: number;
}

const stateConfig = {
  overdrawn: { bg: "bg-red-700", label: "已超支", textColor: "text-white" },
  empty: { bg: "bg-red-500", label: "预算已用完", textColor: "text-white" },
  low: { bg: "bg-orange-500", label: "日均可用偏低", textColor: "text-white" },
  caution: { bg: "bg-yellow-500", label: "注意控制消费", textColor: "text-black" },
  good: { bg: "bg-green-500", label: "预算充足", textColor: "text-white" },
};

export function DailyAllowanceCard({ data }: { data: DailyAllowanceData | null }) {
  if (!data) return null;

  const cfg = stateConfig[data.state];

  const isWeek = data.period === "week";
  const periodLabel = isWeek ? "本周" : "本月";

  const isOverdrawn = data.livingMoney < 0;
  const fmtMoney = (n: number) =>
    `${n < 0 ? "-" : ""}¥${Math.abs(n).toLocaleString("zh-CN", { minimumFractionDigits: 0 })}`;

  return (
    <div className={cn("rounded-xl", cfg.bg, cfg.textColor)}>
      <div className="p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm opacity-90">💰 每日可用额度</p>
            <p className="text-2xl font-bold">
              {isOverdrawn ? fmtMoney(data.remainingPerDay) : `¥${data.remainingPerDay}`}
              <span className="text-sm font-normal opacity-80"> / 天</span>
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm opacity-90">{periodLabel}剩余</p>
            <p className="text-xl font-semibold">{data.daysRemaining} 天</p>
          </div>
        </div>

        <div className="mt-3">
          {!isOverdrawn && (
            <>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/30">
                <div
                  className="h-full rounded-full bg-white/80 transition-all"
                  style={{ width: `${Math.min(100, data.usedPercentage)}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between text-xs opacity-80">
                <span>已过 {data.currentDay}/{data.daysInPeriod} 天</span>
                <span>{fmtMoney(data.livingMoney)}</span>
              </div>
            </>
          )}
          {isOverdrawn && (
            <div className="mt-1 text-center text-sm font-semibold opacity-90">
              已超支 {fmtMoney(Math.abs(data.livingMoney))}
            </div>
          )}
        </div>

        <p className="mt-2 text-xs opacity-80">{cfg.label}</p>
      </div>
    </div>
  );
}
