"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Loader2,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface CatData {
  categoryId: string;
  name: string;
  icon: string;
  total: number;
  parentName: string | null;
}

const COLORS = ["#6366f1", "#22c55e", "#f59e0b", "#ef4444", "#06b6d4", "#ec4899", "#a855f7", "#14b8a6", "#f97316", "#8b5cf6"];

const now = new Date();
const currentYear = now.getFullYear();
const currentMonth = now.getMonth() + 1;

export default function ReportsPage() {
  const router = useRouter();
  const [year, setYear] = useState(currentYear);
  const [month, setMonth] = useState(currentMonth);
  const [tab, setTab] = useState("EXPENSE");
  const [overview, setOverview] = useState({ income: 0, expense: 0, net: 0, incomeChange: null, expenseChange: null, prevIncome: 0, prevExpense: 0 });
  const [catData, setCatData] = useState<CatData[]>([]);
  const [trendData, setTrendData] = useState<{ month: string; income: number; expense: number; net: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiAnalysis, setAiAnalysis] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    async function fetchData() {
      try {
        const [ovRes, catRes, trendRes] = await Promise.all([
          fetch(`/api/reports/overview?year=${year}&month=${month}`),
          fetch(`/api/reports/categories?type=${tab}&year=${year}&month=${month}`),
          fetch("/api/reports/monthly?months=6"),
        ]);
        if (ovRes.status === 401) { router.push("/login"); return; }
        setOverview(await ovRes.json());
        const catJson = await catRes.json();
        setCatData(catJson.data || []);
        setTrendData(await trendRes.json());
      } catch {
        console.error("Failed to fetch reports");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [router, year, month, tab]);

  async function handleAiAnalyze() {
    setAiLoading(true);
    setAiAnalysis(null);
    setAiError("");
    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, month }),
      });
      if (!res.ok) {
        const err = await res.json();
        setAiError(err.error || "分析失败");
        return;
      }
      const data = await res.json();
      setAiAnalysis(data.analysis);
    } catch {
      setAiError("网络错误，请重试");
    } finally {
      setAiLoading(false);
    }
  }

  const prevMonth = () => {
    if (month === 1) { setMonth(12); setYear(year - 1); }
    else setMonth(month - 1);
  };
  const nextMonth = () => {
    if (month === 12) { setMonth(1); setYear(year + 1); }
    else setMonth(month + 1);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-muted-foreground">加载中...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">报表</h1>
        <p className="text-sm text-muted-foreground">收支数据可视化分析</p>
      </div>

      {/* Month navigator */}
      <div className="flex items-center justify-center gap-4">
        <Button variant="outline" size="icon-sm" onClick={prevMonth}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="min-w-32 text-center text-sm font-medium">
          {year}年{month}月
        </span>
        <Button variant="outline" size="icon-sm" onClick={nextMonth}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">收入</CardTitle>
            <TrendingUp className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-success">
              ¥{overview.income.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
            </p>
            {overview.incomeChange !== null && overview.incomeChange !== undefined && (
              <p className="text-xs text-muted-foreground">
                较上月 {overview.incomeChange > 0 ? "+" : ""}{overview.incomeChange.toFixed(1)}%
              </p>
            )}
            {overview.income > 0 && (overview.incomeChange === null || overview.incomeChange === undefined) && (
              <p className="text-xs text-muted-foreground">较上月 新增</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">支出</CardTitle>
            <TrendingDown className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-destructive">
              ¥{overview.expense.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
            </p>
            {overview.expenseChange !== null && overview.expenseChange !== undefined && (
              <p className="text-xs text-muted-foreground">
                较上月 {overview.expenseChange > 0 ? "+" : ""}{overview.expenseChange.toFixed(1)}%
              </p>
            )}
            {overview.expense > 0 && (overview.expenseChange === null || overview.expenseChange === undefined) && (
              <p className="text-xs text-muted-foreground">较上月 新增</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">结余</CardTitle>
            <Wallet className={overview.net >= 0 ? "text-success" : "text-destructive"} />
          </CardHeader>
          <CardContent>
            <p className={`text-2xl font-bold ${overview.net >= 0 ? "text-success" : "text-destructive"}`}>
              ¥{overview.net.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Category breakdown */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium">分类统计</CardTitle>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="EXPENSE">支出</TabsTrigger>
                <TabsTrigger value="INCOME">收入</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent>
          {catData.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              暂无数据
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {/* Pie chart */}
              <div className="flex items-center justify-center">
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={catData}
                      dataKey="total"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                    >
                      {catData.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => [`¥${Number(value || 0).toLocaleString("zh-CN", { minimumFractionDigits: 2 })}`, ""]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              {/* Category list */}
              <div className="space-y-2">
                {catData.map((cat, i) => (
                  <div key={cat.categoryId} className="flex items-center gap-3 text-sm">
                    <div
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: COLORS[i % COLORS.length] }}
                    />
                    <span className="text-lg">{cat.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{cat.name}</p>
                      {cat.parentName && (
                        <p className="text-xs text-muted-foreground">{cat.parentName}</p>
                      )}
                    </div>
                    <span className="font-semibold tabular-nums">
                      ¥{cat.total.toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Monthly trend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">月度趋势</CardTitle>
        </CardHeader>
        <CardContent>
          {trendData.length === 0 ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              暂无数据
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12 }}
                  className="fill-muted-foreground"
                />
                <YAxis
                  tick={{ fontSize: 12 }}
                  className="fill-muted-foreground"
                />
                <Tooltip
                  formatter={(value) => [`¥${Number(value || 0).toLocaleString("zh-CN", { minimumFractionDigits: 2 })}`, ""]}
                />
                <Legend />
                <Bar dataKey="income" name="收入" fill="#22c55e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expense" name="支出" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* AI Analysis */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              AI 分析
            </CardTitle>
            <Button
              variant="outline"
              size="sm"
              onClick={handleAiAnalyze}
              disabled={aiLoading}
            >
              {aiLoading ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="mr-1 h-3.5 w-3.5" />
              )}
              {aiLoading ? "分析中..." : "一键分析"}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {aiError && (
            <p className="text-sm text-destructive">{aiError}</p>
          )}
          {aiAnalysis ? (
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {aiAnalysis}
            </div>
          ) : !aiError ? (
            <p className="text-sm text-muted-foreground">
              点击「一键分析」按钮，AI 将根据本月数据生成财务分析报告
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
